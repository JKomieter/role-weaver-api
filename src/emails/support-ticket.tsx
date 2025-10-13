import {
    Body,
    Container,
    Head,
    Html,
    Img,
    Preview,
    Section,
    Tailwind,
    Text,
} from '@react-email/components';

interface SupportTicketEmailProps {
    name: string;
    email: string;
    message: string;
    ticketId: string;
}

export const SupportTicketEmail = ({
    name,
    email,
    ticketId,
    message,
 }: SupportTicketEmailProps) => {
    return (
        <Html>
            <Head />
            <Preview>
                We received your message!
            </Preview>
            <Tailwind>
                <Body className="mx-auto my-auto bg-white px-2 font-sans">
                    <Container className="mx-auto my-[40px] max-w-[465px] rounded border border-[#eaeaea] border-solid p-[20px]">
                        <Section
                            className="mt-[32px]">
                            <Img
                                src="https://acaqzbtxrwoozsgosvzm.supabase.co/storage/v1/object/public/rw/Role%20Weaver.png"
                                width="130"
                                height="80"
                                alt="Role Weaver Logo"
                                className="mx-auto"
                            />
                        </Section>
                        <Text className='font-normal leading-[1.5]  mb-6 mt-6'>
                            Hi {name},
                        </Text>
                        <Text className='font-normal leading-[1.5] mb-6'>
                            Thanks for reaching out to the Role Weaver support team. This email confirms that we have successfully received your message.
                        </Text>
                        <Text className='font-normal leading-[1.5] mb-6'>
                            <strong>Ticket ID:</strong> {ticketId}
                        </Text>
                        <Text className='font-normal leading-[1.5] mb-6'>
                            <strong>Your Message:</strong><br />
                            {message}
                        </Text>
                        <Text className='font-normal leading-[1.5] mb-6'>
                            Our support team is now reviewing your request. We know you want a quick answer, and we aim to get back to you with a personal response within 24-48 hours.
                        </Text>
                        <Text className='font-normal leading-[1.5] mb-6'>
                            We'll be in touch as soon as we have an update or solution for you.
                        </Text>
                        <Text className='font-normal leading-[1.5] mb-6'>
                            Thanks for being part of the Weaververse! 
                        </Text>
                    </Container>
                </Body>
            </Tailwind>
        </Html>
    )
}

SupportTicketEmail.PreviewProps = {
    name: 'Jane Doe',
    email: 'janedoe@gmail.com',
    message: 'I need help with my account.',
    ticketId: '2',
}

export default SupportTicketEmail;